# How mobilesam-encoder.onnx and mobilesam-decoder.onnx were made (22 Dec 2026). Not used by the site.
#   git clone https://github.com/ChaoningZhang/MobileSAM msam   (Apache-2.0; weights/mobile_sam.pt, sha256 6dbb9052...7d6c2f, copied next to this file)
#   pip install torch torchvision timm onnx numpy ; python make-models.py
# Step 1 exports two graphs (opset 16, for the ONNX Runtime 1.14 that Remove background already uses).
import sys,torch,numpy as np,onnx
sys.path.insert(0,'msam')
from mobile_sam import sam_model_registry
sam=sam_model_registry['vit_t'](checkpoint='mobile_sam.pt').eval()
print('enc',sum(p.numel() for p in sam.image_encoder.parameters())/1e6,'dec',sum(p.numel() for p in sam.mask_decoder.parameters())/1e6)
class Enc(torch.nn.Module):
    def __init__(s): super().__init__(); s.m=sam.image_encoder; s.register_buffer('mean',sam.pixel_mean[None]); s.register_buffer('std',sam.pixel_std[None])
    def forward(s,x): return s.m((x-s.mean)/s.std)
class Dec(torch.nn.Module):
    def __init__(s):
        super().__init__(); s.d=sam.mask_decoder; s.p=sam.prompt_encoder; s.register_buffer('pe',sam.prompt_encoder.get_dense_pe())
    def forward(s,emb,pts,lab):
        p=s.p; c=(pts+0.5)/1024.0; e=p.pe_layer._pe_encoding(c); l=lab.unsqueeze(-1)
        e=torch.where(l==-1,torch.zeros_like(e),e)
        e=e+p.not_a_point_embed.weight*(l==-1).float()
        for i in range(4): e=e+p.point_embeddings[i].weight*(l==i).float()
        dense=p.no_mask_embed.weight.reshape(1,-1,1,1).expand(1,-1,64,64)
        m,iou=s.d.predict_masks(image_embeddings=emb,image_pe=s.pe,sparse_prompt_embeddings=e,dense_prompt_embeddings=dense)
        return m,iou
x=torch.rand(1,3,1024,1024)*255
with torch.no_grad():
    enc=Enc().eval(); dec=Dec().eval(); emb=enc(x); print(emb.shape)
    torch.onnx.export(enc,x,'enc.onnx',input_names=['image'],output_names=['embedding'],opset_version=16,dynamo=False)
    pts=torch.tensor([[[500.,500.],[0,0]]]); lab=torch.tensor([[1.,-1.]])
    m,i=dec(emb,pts,lab); print(m.shape,i)
    torch.onnx.export(dec,(emb,pts,lab),'dec.onnx',input_names=['embedding','points','labels'],output_names=['masks','iou'],dynamic_axes={'points':{0:'b',1:'n'},'labels':{0:'b',1:'n'},'masks':{0:'b'},'iou':{0:'b'}},opset_version=16,dynamo=False)

# Step 2: weight-only int8 (per channel) storage: w = Cast(int8)*scale, folded back to float32 when the session loads
import onnx,numpy as np,sys
from onnx import numpy_helper as nh, helper as h, TensorProto as T
def shrink(src,dst,fp16=()):
    m=onnx.load(src); g=m.graph; new=[]; keep=[]; 
    for n in list(g.node):   # big float constants (attention biases) become weights too
        if n.op_type=='Constant' and n.attribute[0].name=='value':
            a=nh.to_array(n.attribute[0].t)
            if a.dtype==np.float32 and a.size>=2048: g.initializer.append(nh.from_array(a.copy(),n.output[0])); g.node.remove(n)
    for t in list(g.initializer):
        a=nh.to_array(t)
        if a.dtype!=np.float32 or a.size<2048: keep.append(t); continue
        ax=0
        if a.ndim==2: ax=1 if a.shape[1]<=a.shape[0] else 0
        red=tuple(i for i in range(a.ndim) if i!=ax); s=np.abs(a).max(axis=red,keepdims=True)/127; s[s==0]=1
        q=np.clip(np.round(a/s),-127,127).astype(np.int8)
        n=t.name; keep+= [nh.from_array(q,n+'_q'),nh.from_array(s.astype(np.float32),n+'_s')]
        new+=[h.make_node('Cast',[n+'_q'],[n+'_f'],to=T.FLOAT),h.make_node('Mul',[n+'_f',n+'_s'],[n])]
    nodes=list(g.node); del g.node[:]; g.node.extend(new+nodes); del g.initializer[:]; g.initializer.extend(keep)
    onnx.checker.check_model(m); onnx.save(m,dst)
shrink('enc.onnx','mobilesam-encoder.onnx'); shrink('dec.onnx','mobilesam-decoder.onnx')

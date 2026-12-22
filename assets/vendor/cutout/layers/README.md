# Models for "Image to layers" (fetched on first use only, never in the install shell)
| File | What | Licence |
| --- | --- | --- |
| mobilesam-encoder.onnx (7.3 MB), mobilesam-decoder.onnx (5.4 MB) | MobileSAM, official weights, stored as 8-bit (`make-models.py`) | Apache-2.0 (mobilesam-LICENSE) |
| tesseract.min.js, tesseract-worker.min.js | tesseract.js 7.0.0 (npm) | Apache-2.0 (tesseract-LICENSE) |
| tesseract-core-simd-lstm.js + .wasm (2.9 MB) | tesseract.js-core 7.0.0 (npm) | Apache-2.0 |
| ara.traineddata.gz (1.7 MB), eng.traineddata.gz (3.0 MB) | Tesseract 4.0.0_best_int data, `@tesseract.js-data/ara` + `/eng` 1.0.0 (npm) | Apache-2.0 data, MIT package |

They sit under `vendor/cutout/` so `sw.js` keeps them in the media cache that updates do not clear. The ONNX runtime is the one in the folder above.

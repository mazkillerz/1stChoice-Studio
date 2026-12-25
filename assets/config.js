/* Studio's online storage (Supabase). The publishable key is meant to be public:
   every table and file is locked to signed-in team members by the database's own rules. */
window.STUDIO_CONFIG={
  supabaseUrl:'https://bvlqzvyhlusfbzzcmskp.supabase.co',
  supabaseKey:'sb_publishable_l5nLlsged6VV6HDhHKfKaA_vxZwmHLi',
  teamEmail:'team@1stchoice.cloud',   // the one shared team login; people only type the team password
  bucket:'studio',
  storageLimit:1073741824            // what the storage plan holds, in bytes (free plan: 1 GB); Settings and the "almost full" warning use it
};

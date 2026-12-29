// GitHub project Pages uses /repo-name; a custom domain uses the root.
// Never place keys or user data in this config (Expo bundles it publicly).
module.exports=({config})=>{
 const base=(process.env.PAGES_BASE_PATH||'').replace(/\/$/,'');
 if(base&&!/^\/[a-zA-Z0-9._-]+$/.test(base))throw Error('PAGES_BASE_PATH must be empty (custom domain) or /repository-name.');
 return {...config,experiments:{...config.experiments,baseUrl:base}};
};

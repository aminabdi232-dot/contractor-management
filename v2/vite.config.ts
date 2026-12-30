import {validateConfig} from "./src/configValidation";
import {defineConfig,loadEnv} from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({mode,command})=>{
  const env=loadEnv(mode,process.cwd(),"VITE_");
  return {base:"./",plugins:[react(),{
    name:"installation-config",
    generateBundle(){
      if(command!=="build")return;
      const supabaseUrl=env.VITE_SUPABASE_URL;
      const publishableKey=env.VITE_SUPABASE_PUBLISHABLE_KEY;
      if(!supabaseUrl||!publishableKey||publishableKey.startsWith("sb_secret_"))this.error("Configure a public Supabase URL and publishable key before building.");
      this.emitFile({type:"asset",fileName:"runtime-config.json",source:JSON.stringify(validateConfig({supabaseUrl,publishableKey}),null,2)+"\n"});
    }
  }]};
});

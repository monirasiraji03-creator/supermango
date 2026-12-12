import {handle} from "./handler.mjs";
Deno.serve(req=>handle(req,key=>Deno.env.get(key)));

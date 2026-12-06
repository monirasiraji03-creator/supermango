import {handle} from "./handler.mjs";
Deno.serve(req=>handle(req,n=>Deno.env.get(n)));

import { handle } from "./handler.mjs";

Deno.serve(request => handle(request, name => Deno.env.get(name)));

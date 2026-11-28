import { handler } from './handler.mjs';
Deno.serve(req => handler(req, name => Deno.env.get(name)));

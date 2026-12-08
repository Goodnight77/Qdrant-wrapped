import { handle } from './_handler.mjs';
export const GET = (request) => handle(request, 'github');

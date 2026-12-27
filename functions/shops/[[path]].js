// Everything under /shops goes through here, so nothing there opens without a login check.
import { handle } from '../../shops/server/app.js';

export const onRequest = ({ request, env }) => handle(request, env);

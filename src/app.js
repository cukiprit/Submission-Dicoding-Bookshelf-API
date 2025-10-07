import 'dotenv/config';
import Hapi from '@hapi/hapi';
import bookRoute from './routes/book-route.js';

export const init = async () => {
  const server = Hapi.server({
    port: process.env.APP_PORT || 9000,
    host: process.env.APP_HOST || "0.0.0.0",
    routes: { cors: { origin: ["*"] } }
  });

  server.route(bookRoute);

  await server.start();
  console.log(`Bookshelf API running on ${server.info.uri}`)
}

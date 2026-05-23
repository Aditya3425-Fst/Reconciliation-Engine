const app = require('./app');
const config = require('./config');
const { connectDatabase } = require('./db/connection');

// pehle Mongo connect, phir Express start — order matter karta hai
async function startServer() {
  await connectDatabase();

  app.listen(config.port, () => {
    console.log(
      `Transaction Reconciliation Engine listening on port ${config.port}`
    );
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});

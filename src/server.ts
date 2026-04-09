import 'dotenv/config';
import app from './app.js';
import { bootstrapDatabase } from './services/bootstrap-db.service.js';
const PORT = process.env.PORT ?? 3000;

async function startServer() {
  try {
    await bootstrapDatabase();
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to bootstrap database:", error);
    process.exit(1);
  }
}

void startServer();
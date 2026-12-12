import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import User, { USER_ROLES } from '../models/User.js';
import { adminBootstrapSchema } from '../validators/authValidators.js';
import { formatUser } from './userFormatter.js';

const PLACEHOLDER_PASSWORDS = new Set(['replace-with-strong-admin-password']);

/**
 * Idempotently initialize the first ADMIN account from environment variables.
 * Never logs plaintext passwords or creates duplicate initial admin accounts.
 * @param {{ name?: string, email?: string, password?: string }} [credentials]
 */
export const bootstrapAdmin = async (credentials = env.adminBootstrap) => {
  if (!credentials?.password || PLACEHOLDER_PASSWORDS.has(credentials.password)) {
    throw new Error(
      'ADMIN_PASSWORD must be configured with a non-placeholder strong password in environment variables.'
    );
  }

  const parsed = adminBootstrapSchema.safeParse(credentials);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid admin bootstrap configuration: ${issues}`);
  }

  const { name, email, password } = parsed.data;

  const existingAdmin = await User.findOne({ role: USER_ROLES.ADMIN });
  if (existingAdmin) {
    return {
      created: false,
      message: 'Initial ADMIN account already exists; skipping creation.',
      user: formatUser(existingAdmin),
    };
  }

  const existingByEmail = await User.findOne({ email });
  if (existingByEmail) {
    throw new Error(
      'Cannot bootstrap initial ADMIN: a non-admin user already exists with ADMIN_EMAIL.'
    );
  }

  const adminUser = await User.create({
    name,
    email,
    password,
    role: USER_ROLES.ADMIN,
  });

  return {
    created: true,
    message: 'Initial ADMIN account created successfully.',
    user: formatUser(adminUser),
  };
};

const runCli = async () => {
  try {
    await connectDatabase();
    const result = await bootstrapAdmin();
    console.log(`[seed:admin] ${result.message}`, {
      id: result.user.id,
      email: result.user.email,
      role: result.user.role,
    });
    await disconnectDatabase();
    process.exit(0);
  } catch (err) {
    console.error('[seed:admin] Failed:', err.message);
    await disconnectDatabase().catch(() => {});
    process.exit(1);
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}

import { prisma } from '../lib/db';

async function test() {
  try {
    console.log('Testing DB connection...');
    const users = await prisma.user.findMany({
      include: { doctorProfile: true }
    });
    console.log('Found users count:', users.length);
    console.log('Users sample:', JSON.stringify(users, null, 2));
  } catch (err) {
    console.error('DB ERROR TRACEBACK:', err);
  } finally {
    await prisma.$disconnect();
  }
}

test();

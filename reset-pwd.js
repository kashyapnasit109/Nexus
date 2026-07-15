const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

async function main() {
    const prisma = new PrismaClient();
    const newPassword = 'password123';
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
        where: { studentId: '24CS109' },
        data: { password: hashedPassword }
    });
    console.log('Password reset successfully to: ' + newPassword);
    await prisma.$disconnect();
}

main().catch(console.error);

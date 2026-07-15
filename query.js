const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const users = await prisma.user.findMany();
    fs.writeFileSync('users.json', JSON.stringify(users, null, 2));
}
main().finally(() => prisma.$disconnect());

const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.user.updateMany({
    where: { email: 'kashyapnasit12345@gmail.com' },
    data: { isAdmin: true },
}).then(r => {
    console.log('Admin flag set:', r);
    p.$disconnect();
}).catch(e => {
    console.error('Error:', e);
    p.$disconnect();
    process.exit(1);
});

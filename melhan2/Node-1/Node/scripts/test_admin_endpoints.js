
const http = require('http');

function request(method, path, body = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 5000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer SUPER_ADMIN_BYPASS' // Bypass Token
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    resolve({ status: res.statusCode, body: json });
                } catch (e) {
                    resolve({ status: res.statusCode, body: data });
                }
            });
        });

        req.on('error', reject);

        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function run() {
    console.log("=== Testing Admin Endpoints ===");

    // 1. GET /api/users
    console.log("\n1. GET /api/users");
    const usersRes = await request('GET', '/api/users');
    console.log(`Status: ${usersRes.status}`);
    if (usersRes.body.users) {
        console.log(`Found ${usersRes.body.users.length} users.`);
    } else {
        console.log("Response:", usersRes.body);
    }

    // 2. POST /api/products
    console.log("\n2. POST /api/products");
    const newProduct = {
        name: "Test Beef Stake " + Date.now(),
        description: "Juicy test steak",
        price: 500,
        category: "Premium Cuts",
        is_available: true,
        variations: [
            { weight: '1kg', price: 500, stock_quantity: 10, is_active: true }
        ]
    };
    const createRes = await request('POST', '/api/products', newProduct);
    console.log(`Status: ${createRes.status}`);
    console.log("Response:", createRes.body);

    // 3. GET /api/products (List)
    console.log("\n3. GET /api/products");
    const listRes = await request('GET', '/api/products');
    console.log(`Status: ${listRes.status}`);
    if (Array.isArray(listRes.body)) {
        const found = listRes.body.find(p => p.name === newProduct.name);
        console.log("Newly created product found:", !!found);
    } else {
        console.log("Response:", listRes.body);
    }
}

run();


const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config();

const appUrl = 'http://localhost:5000'; // Assuming server is running

async function testFetchOrders() {
    const email = 'nadeemqureishi345@gmail.com';
    const password = 'root'; // Guessing password from .env DB password (often reused in dev) or '123456'. 
    // Wait, task.md said `Limra@beef`.
    const actualPassword = 'Limra@beef';

    console.log('1. Attempting Login...');
    const fetch = (await import('node-fetch')).default;

    try {
        const loginRes = await fetch(`${appUrl}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: actualPassword })
        });

        const loginData = await loginRes.json();

        if (!loginRes.ok) {
            console.error('Login Failed:', loginData);
            return;
        }

        console.log('Login Successful. Token:', loginData.token ? 'Yes' : 'No');
        const token = loginData.token;

        console.log('2. Fetching Orders...');
        const ordersRes = await fetch(`${appUrl}/api/orders`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const ordersData = await ordersRes.json();

        if (!ordersRes.ok) {
            console.error('Fetch Orders Failed:', ordersData);
        } else {
            console.log(`Fetch Orders Success. Count: ${ordersData.orders ? ordersData.orders.length : 0}`);
            if (ordersData.orders && ordersData.orders.length > 0) {
                console.log('First Order:', JSON.stringify(ordersData.orders[0], null, 2));
            } else {
                console.log('Response:', JSON.stringify(ordersData, null, 2));
            }
        }

    } catch (err) {
        console.error('Test Script Error:', err);
    }
}

testFetchOrders();

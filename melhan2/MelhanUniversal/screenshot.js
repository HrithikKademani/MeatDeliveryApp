const puppeteer = require('puppeteer');
const fs = require('fs');

async function run() {
    const outDir = 'C:\\rnapp\\melhan2\\MelhanUniversal\\screenshots';
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

    const browser = await puppeteer.launch({ headless: 'new' });
    const page = await browser.newPage();
    
    // Set 9:16 aspect ratio, within Google Play limits (1080x1920)
    await page.setViewport({ width: 1080, height: 1920 });

    console.log('Navigating to http://localhost:8081...');
    
    let loaded = false;
    for (let i = 0; i < 5; i++) {
        try {
            await page.goto('http://localhost:8081', { waitUntil: 'domcontentloaded', timeout: 120000 });
            loaded = true;
            break;
        } catch (e) {
            console.log('Retry ' + i + '...', e.message);
            await new Promise(r => setTimeout(r, 5000));
        }
    }
    
    if (!loaded) {
        console.log('Failed to load page');
        await browser.close();
        return;
    }

    // Wait for redirect to login
    await new Promise(r => setTimeout(r, 10000));
    
    console.log('Attempting to log in...');
    const emailInput = await page.$('input[placeholder="Enter your email"]');
    const pwdInput = await page.$('input[placeholder="Enter your password"]');
    
    if (emailInput && pwdInput) {
        await emailInput.type('test@gmail.com');
        await pwdInput.type('1234567890');
        
        const elements = await page.$$('div[role="button"], div[tabindex="0"]');
        for (let el of elements) {
            const text = await el.evaluate(x => x.innerText);
            if (text && text.includes('Sign In')) {
                await el.click();
                break;
            }
        }
        await new Promise(r => setTimeout(r, 10000));
    }

    const routes = [
        { path: 'cart', name: '04_cart' },
        { path: 'orders', name: '05_orders' },
        { path: 'profile', name: '06_profile' },
        { path: 'settings', name: '07_settings' }
    ];

    for (let route of routes) {
        console.log(`Navigating to ${route.name}... waiting 15 seconds for data to load`);
        await page.goto(`http://localhost:8081/(customer)/${route.path}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        
        // Wait 15 seconds to ensure all network requests/Supabase finishes loading
        await new Promise(r => setTimeout(r, 15000)); 
        
        await page.screenshot({ path: `${outDir}\\${route.name}.png` });
    }

    console.log('Done capturing remaining screenshots!');
    await browser.close();
}

run().catch(console.error);

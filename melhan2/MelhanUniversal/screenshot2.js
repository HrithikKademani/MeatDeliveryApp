const puppeteer = require('puppeteer');
const fs = require('fs');

async function run() {
    const outDir = 'C:\\rnapp\\melhan2\\MelhanUniversal\\screenshots';
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

    const browser = await puppeteer.launch({ headless: 'new' });
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920 });

    console.log('Navigating to http://localhost:8081...');
    let loaded = false;
    for (let i = 0; i < 5; i++) {
        try {
            await page.goto('http://localhost:8081', { waitUntil: 'domcontentloaded', timeout: 60000 });
            loaded = true;
            break;
        } catch (e) {
            console.log('Retry ' + i + '...', e.message);
            await new Promise(r => setTimeout(r, 5000));
        }
    }
    
    if (!loaded) return;

    await new Promise(r => setTimeout(r, 8000));
    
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
        await new Promise(r => setTimeout(r, 8000));
    }

    console.log('Navigating to profile page...');
    await page.goto('http://localhost:8081/(customer)/profile', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 10000)); // wait for profile to load

    // Find and click "Addresses" tab
    console.log('Clicking Addresses tab...');
    const tabs = await page.$$('div[role="button"], div[tabindex="0"]');
    for (let el of tabs) {
        const text = await el.evaluate(x => x.innerText);
        if (text && text.trim() === 'Addresses') {
            await el.click();
            break;
        }
    }
    await new Promise(r => setTimeout(r, 5000)); // wait for addresses to fetch
    await page.screenshot({ path: `${outDir}\\10_address.png` });
    console.log('Saved 10_address.png');

    // Find and click "Profile" tab to go back
    console.log('Clicking Profile tab...');
    const tabs2 = await page.$$('div[role="button"], div[tabindex="0"]');
    for (let el of tabs2) {
        const text = await el.evaluate(x => x.innerText);
        if (text && text.trim() === 'Profile') {
            await el.click();
            break;
        }
    }
    await new Promise(r => setTimeout(r, 3000));

    // Find and click "Edit Profile"
    console.log('Clicking Edit Profile...');
    const btns = await page.$$('div[role="button"], div[tabindex="0"]');
    for (let el of btns) {
        const text = await el.evaluate(x => x.innerText);
        if (text && text.includes('Edit Profile')) {
            await el.click();
            break;
        }
    }
    await new Promise(r => setTimeout(r, 3000)); // wait for modal
    await page.screenshot({ path: `${outDir}\\11_edit_profile.png` });
    console.log('Saved 11_edit_profile.png');

    await browser.close();
}

run().catch(console.error);

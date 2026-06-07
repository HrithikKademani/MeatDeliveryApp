
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

const products = [
    {
        name: 'Premium Beef Curry Cut',
        description: 'Fresh, tender cuts perfect for curry.',
        price: 450,
        category: 'Curry Cuts',
        image_url: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800',
        is_available: true,
        variations: [{ weight: '1kg', price: 450, is_active: true }]
    },
    {
        name: 'Beef Bone Marrow',
        description: 'Rich and flavorful marrow bones.',
        price: 200,
        category: 'Special',
        image_url: 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=800',
        is_available: true,
        variations: [{ weight: '500g', price: 200, is_active: true }]
    },
    {
        name: 'Sirloin Steak',
        description: 'Premium steak cut.',
        price: 850,
        category: 'Steaks',
        image_url: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800',
        is_available: true,
        variations: [{ weight: '1kg', price: 850, is_active: true }]
    }
];

async function seed() {
    console.log('Starting seed...');

    for (const p of products) {
        // Insert product
        const { data: productData, error: pError } = await supabase
            .from('products')
            .insert({
                name: p.name,
                description: p.description,
                price: p.price,
                category: p.category,
                image_url: p.image_url,
                is_available: p.is_available
            })
            .select()
            .single();

        if (pError) {
            console.error('Error inserting product:', p.name, pError.message);
            continue;
        }

        console.log('Inserted:', p.name);

        // Insert variations
        if (p.variations && p.variations.length > 0) {
            const variations = p.variations.map(v => ({
                product_id: productData.id,
                weight: v.weight,
                price: v.price,
                is_active: v.is_active
            }));

            const { error: vError } = await supabase
                .from('product_variations')
                .insert(variations);

            if (vError) {
                console.error('Error inserting variations for:', p.name, vError.message);
            } else {
                console.log('Inserted variations for:', p.name);
            }
        }
    }
    console.log('Seed completed.');
}

seed();

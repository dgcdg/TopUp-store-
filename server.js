const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY); 
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

const DB_FILE = path.join(__dirname, 'database.json');

function addGemsToDB(userId, gemsAmount) {
    let data = { users: {} };
    if (fs.existsSync(DB_FILE)) {
        data = JSON.parse(fs.readFileSync(DB_FILE));
    }
    if (!data.users[userId]) data.users[userId] = { gems: 0 };
    data.users[userId].gems += gemsAmount;
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
    console.log(`✅ تم إضافة ${gemsAmount} جواهر للمستخدم ${userId}.`);
}

// إنشاء طلب الدفع
app.post('/create-payment-intent', express.json(), async (req, res) => {
    const { amount, userId } = req.body;
    try {
        const paymentIntent = await stripe.paymentIntents.create({
            amount: amount,
            currency: 'usd',
            metadata: { userId: userId, gems: (amount / 100) * 10 } 
        });
        res.send({ clientSecret: paymentIntent.client_secret });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// الـ Webhook (المحرك الأوتوماتيكي)
app.post('/webhook', express.raw({type: 'application/json'}), (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
        event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET); 
    } catch (err) {
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    if (event.type === 'payment_intent.succeeded') {
        const paymentIntent = event.data.object;
        addGemsToDB(paymentIntent.metadata.userId, parseInt(paymentIntent.metadata.gems));
    }
    res.json({received: true});
});

app.listen(PORT, () => console.log(`السيرفر يعمل على بورت ${PORT}`));
  

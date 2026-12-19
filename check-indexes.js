const mongoose = require('mongoose');

async function checkIndexes() {
    await mongoose.connect('mongodb://127.0.0.1:27017/wanderlust');
    const db = mongoose.connection.db;
    const collection = db.collection('listings');
    const indexes = await collection.indexes();
    console.log('INDEXES FOR LISTINGS:');
    console.log(JSON.stringify(indexes, null, 2));
    await mongoose.connection.close();
}

checkIndexes().catch(err => console.error(err));

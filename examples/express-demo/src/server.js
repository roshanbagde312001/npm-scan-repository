const express = require('express');
const backendFlow = require('backend-flow');
const userRoutes = require('./routes/user.routes');

const app = express();
app.use('/backend-flow', backendFlow()); // open http://localhost:3000/backend-flow
app.use(express.json());
app.use('/api/users', userRoutes);

app.listen(3000, () => console.log('Demo on http://localhost:3000'));
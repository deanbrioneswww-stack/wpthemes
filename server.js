const path = require('path');
const express = require('express');
require('dotenv').config();

// Use the shared Express app (routes, middleware, DB connection ensured inside app.js)
const app = require('./app');

// In production, when running this server directly (not via Netlify functions),
// serve the React build from client/build
if (process.env.NODE_ENV === 'production') {
  const buildPath = path.join(__dirname, 'client', 'build');
  app.use(express.static(buildPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(buildPath, 'index.html'));
  });
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

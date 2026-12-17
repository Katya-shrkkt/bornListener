
const app = require('./app');

const PORT = 3000;

app.listen(PORT, () => {
  console.log(`Born Listener server started: http://localhost:${PORT}`);
});

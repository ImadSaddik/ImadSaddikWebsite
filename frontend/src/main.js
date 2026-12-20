import { createApp } from "vue";
import App from "./App.vue";
import router from "./router";
import axios from "axios";

import "@/styles/main.css";

axios.defaults.baseURL = "/";

const app = createApp(App);

app.use(router, axios);

router.isReady().then(() => {
  app.mount("#app");
});

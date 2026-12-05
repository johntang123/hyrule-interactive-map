/* 云服务公开配置
 * 以下三个值来自 workbuddy_cloud_service 的 activate 返回（publicConfig），
 * 属于可公开的前端配置：publishableKey 只标识应用，不携带权限；
 * 真正的鉴权由服务端按 Origin 与登录会话执行。
 * 修改应用或重新发布后若域名变化，需同步更新这里的 endpoint。
 */
window.CLOUD_CONFIG = {
  endpoint: "https://hyrule-map.app.workbuddy.host",
  oauthRelayBaseUrl: "https://www.workbuddy.cn/v2/as/genie-baas/oauth",
  publishableKey: "wbpk_SwshCWweMNkCNWV3HJaolY_uSVPHaE14mTij5YQTynYlfygtOn11eJe",
  /* 只有部署在该域名下时，服务端的 Origin 校验才会通过 */
  appOrigin: "hyrule-map.app.workbuddy.host",
  /* 自建部署：这些 host 通过同源反向代理 /.cloud/ 访问同一后端（见主机 nginx 配置）。
     命中后 endpoint 取 location.origin，请求由反代改写 Origin 后转发。 */
  proxyHosts: ["47.96.84.212:18080", "47.96.84.212:18443"]
};

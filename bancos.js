const RTBanks = (() => {
  async function source(path) {
    const response = await fetch(path);
    if (!response.ok) throw Error('Banco de questões indisponível.');
    return response;
  }
  async function diagnostics() {
    const html = await (await source('./simulados.html')).text();
    const node = new DOMParser().parseFromString(html, 'text/html').getElementById('bank');
    return JSON.parse(node.textContent);
  }
  async function official() {
    return (await source('./provas-data.json')).json();
  }
  return {diagnostics, official};
})();

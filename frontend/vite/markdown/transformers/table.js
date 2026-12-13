export function tableTransformer(markdownItInstance) {
  markdownItInstance.renderer.rules.table_open = function () {
    return "<DataTable>";
  };

  markdownItInstance.renderer.rules.table_close = function () {
    return "</DataTable>\n";
  };
}

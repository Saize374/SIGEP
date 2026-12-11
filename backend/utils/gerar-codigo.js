exports.codigoFinal = (id) => `REC-${new Date().getFullYear()}-${String(id).padStart(5, '0')}`;

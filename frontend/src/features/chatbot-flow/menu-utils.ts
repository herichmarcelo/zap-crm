/** Parse legado: primeira linha = pergunta; demais = opções numeradas. */
export const parseMenuPreview = (message?: string): { prompt: string; options: string[] } => {
  const lines = String(message || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const prompt = lines[0] || 'Qual opção deseja?';
  const options = lines
    .slice(1)
    .map((line) => line.replace(/^\d+\s*[\)\.\-:]?\s*/, '').trim())
    .filter(Boolean);

  return {
    prompt,
    options: options.length > 0 ? options : ['Opção 1', 'Opção 2', 'Opção 3'],
  };
};

export const serializeMenuMessage = (prompt: string, options: string[]): string => {
  const cleanPrompt = prompt.trim() || 'Qual setor você quer falar?';
  const cleanOptions = options.map((opt) => opt.trim()).filter(Boolean);
  const finalOptions = cleanOptions.length > 0 ? cleanOptions : ['Opção 1', 'Opção 2', 'Opção 3'];
  return [cleanPrompt, ...finalOptions].join('\n');
};

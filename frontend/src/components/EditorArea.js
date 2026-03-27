import React, { useImperativeHandle, useRef, forwardRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';

// Map file extension to Monaco language
function getMonacoLang(filePath, projectLang) {
  if (!filePath) return projectLang === 'python' ? 'python' : 'javascript';
  const ext = filePath.split('.').pop().toLowerCase();
  const map = { js: 'javascript', mjs: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', py: 'python', html: 'html', css: 'css', json: 'json', md: 'markdown', sh: 'shell' };
  return map[ext] || (projectLang === 'python' ? 'python' : 'javascript');
}

const EditorArea = forwardRef(function EditorArea({ file, language, onChange, onSave }, ref) {
  const monacoRef = useRef(null);
  const editorRef = useRef(null);
  // Always keep a ref to the latest onSave so Monaco's addCommand
  // (which only captures the closure once at mount) calls the current version.
  const onSaveRef = useRef(onSave);
  useEffect(() => { onSaveRef.current = onSave; }, [onSave]);

  useImperativeHandle(ref, () => ({
    revealLine: (line) => {
      if (editorRef.current) {
        editorRef.current.revealLineInCenter(line);
        editorRef.current.setPosition({ lineNumber: line, column: 1 });
        editorRef.current.focus();
      }
    },
    focus: () => editorRef.current?.focus(),
  }));

  function handleMount(editor, monaco) {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Ctrl+S / Cmd+S — always calls through the ref, so it gets the latest handleSave
    // even after activeFile changes (Monaco only runs addCommand once at mount)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      if (onSaveRef.current) onSaveRef.current();
    });

    // Ctrl+Z / Ctrl+Y are handled natively by Monaco (undo/redo)
    editor.focus();
  }

  const monacoLang = getMonacoLang(file?.path, language);

  const s = {
    wrapper: { height: '100%', width: '100%', display: 'flex', flexDirection: 'column' },
    placeholder: {
      flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', gap: '12px', color: 'var(--text-muted)', fontSize: '14px',
    },
  };

  if (!file) {
    return (
      <div style={s.placeholder}>
        <div style={{ fontSize: '40px' }}>📂</div>
        <div>Open a file from the explorer to start editing</div>
        <div style={{ fontSize: '12px' }}>Ctrl+S to save · Ctrl+Z undo · Ctrl+Y redo</div>
      </div>
    );
  }

  return (
    <div style={s.wrapper}>
      <Editor
        height="100%"
        language={monacoLang}
        value={file.content}
        theme="vs-dark"
        onChange={val => onChange && onChange(val || '')}
        onMount={handleMount}
        options={{
          fontSize: 13,
          fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
          fontLigatures: true,
          minimap: { enabled: false },
          wordWrap: 'on',
          scrollBeyondLastLine: false,
          padding: { top: 12, bottom: 12 },
          lineNumbers: 'on',
          renderWhitespace: 'selection',
          bracketPairColorization: { enabled: true },
          guides: { bracketPairs: true },
          suggestOnTriggerCharacters: true,
          quickSuggestions: true,
          tabSize: 2,
          insertSpaces: true,
        }}
      />
    </div>
  );
});

export default EditorArea;

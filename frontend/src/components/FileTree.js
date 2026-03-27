import React, { useState } from 'react';

const FILE_ICONS = {
  js:'🟡', jsx:'🟡', ts:'🔷', tsx:'🔷',
  py:'🐍', html:'🌐', css:'🎨',
  json:'📋', md:'📝', txt:'📄', sh:'⚙️',
};
function getIcon(name, isDir) {
  if (isDir) return '📁';
  const ext = name.split('.').pop().toLowerCase();
  return FILE_ICONS[ext] || '📄';
}

function TreeNode({ node, depth, activePath, onFileClick, onCreateItem, onDeleteItem, projectLanguage }) {
  const [expanded, setExpanded]   = useState(depth < 2);
  const [creating, setCreating]   = useState(null);
  const [newName, setNewName]     = useState('');
  const [hovered, setHovered]     = useState(false);
  const isActive = node.path === activePath;

  async function submitCreate(e) {
    if (e.key === 'Enter' && newName.trim()) {
      const fullPath = node.type === 'folder' ? `${node.path}/${newName.trim()}` : newName.trim();
      await onCreateItem(fullPath, creating);
      setCreating(null); setNewName('');
    }
    if (e.key === 'Escape') { setCreating(null); setNewName(''); }
  }

  function handleDelete(e) {
    e.stopPropagation();
    const label = node.type === 'folder' ? `folder "${node.name}" and all its contents` : `file "${node.name}"`;
    if (window.confirm(`Delete ${label}? This cannot be undone.`)) {
      onDeleteItem(node.path);
    }
  }

  return (
    <div>
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 4,
          padding: `3px 8px 3px ${8 + depth * 14}px`,
          cursor: 'pointer',
          background: isActive ? 'var(--bg-active)' : hovered ? 'var(--bg-hover)' : 'transparent',
          color: isActive ? 'var(--temari-green)' : 'var(--text-secondary)',
          fontSize: 12, userSelect: 'none',
          borderLeft: isActive ? '2px solid var(--temari-green)' : '2px solid transparent',
          position: 'relative',
        }}
        onClick={() => { if (node.type === 'folder') setExpanded(e => !e); else onFileClick(node.path); }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <span style={{ fontSize: 11 }}>{node.type === 'folder' ? (expanded ? '▾' : '▸') : ' '}</span>
        <span style={{ fontSize: 13 }}>{getIcon(node.name, node.type === 'folder')}</span>
        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {node.name}
        </span>

        {/* Action buttons — visible on hover */}
        {hovered && (
          <div style={{ display: 'flex', gap: 2, marginLeft: 4 }} onClick={e => e.stopPropagation()}>
            {node.type === 'folder' && (
              <>
                <button
                  onClick={() => { setCreating('file'); setExpanded(true); }}
                  title="New file inside"
                  style={{ background:'none', color:'var(--temari-green)', fontSize:13, padding:'1px 3px', lineHeight:1, cursor:'pointer' }}
                >+</button>
                <button
                  onClick={() => { setCreating('folder'); setExpanded(true); }}
                  title="New folder inside"
                  style={{ background:'none', color:'var(--text-muted)', fontSize:13, padding:'1px 3px', lineHeight:1, cursor:'pointer' }}
                >📁</button>
              </>
            )}
            {/* Don't allow deleting temari_meta.json or README.md */}
            {!['temari_meta.json', 'README.md'].includes(node.name) && (
              <button
                onClick={handleDelete}
                title={`Delete ${node.name}`}
                style={{ background:'none', color:'var(--color-error)', fontSize:12, padding:'1px 4px', lineHeight:1, cursor:'pointer', borderRadius:3 }}
              >✕</button>
            )}
          </div>
        )}
      </div>

      {node.type === 'folder' && expanded && (
        <div>
          {(node.children || []).map(child => (
            <TreeNode
              key={child.path} node={child} depth={depth + 1}
              activePath={activePath} onFileClick={onFileClick}
              onCreateItem={onCreateItem} onDeleteItem={onDeleteItem}
              projectLanguage={projectLanguage}
            />
          ))}
          {creating && (
            <div style={{ padding: `3px 8px 3px ${8 + (depth + 1) * 14}px` }}>
              <input
                autoFocus value={newName} onChange={e => setNewName(e.target.value)}
                onKeyDown={submitCreate}
                onBlur={() => { setCreating(null); setNewName(''); }}
                placeholder={creating === 'file' ? `new.${projectLanguage === 'python' ? 'py' : 'js'}` : 'folder-name'}
                style={{ fontSize: 12, width: 150, padding: '2px 6px' }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function FileTree({ files, activeFilePath, onFileClick, onCreateItem, onDeleteItem, showHidden, onToggleHidden, projectLanguage }) {
  const [newRootName, setNewRootName] = useState('');
  const [creatingRoot, setCreatingRoot] = useState(null);

  async function submitRoot(e) {
    if (e.key === 'Enter' && newRootName.trim()) {
      await onCreateItem(newRootName.trim(), creatingRoot);
      setCreatingRoot(null); setNewRootName('');
    }
    if (e.key === 'Escape') { setCreatingRoot(null); setNewRootName(''); }
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'8px 10px', borderBottom:'1px solid var(--border)', fontSize:11, fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'.5px', flexShrink:0 }}>
        <span>Explorer</span>
        <div style={{ display:'flex', gap:4 }}>
          <button onClick={() => setCreatingRoot('file')}  title="New file"   style={{ background:'none', color:'var(--text-muted)', fontSize:14, padding:'2px 5px', cursor:'pointer' }}>📄</button>
          <button onClick={() => setCreatingRoot('folder')} title="New folder" style={{ background:'none', color:'var(--text-muted)', fontSize:14, padding:'2px 5px', cursor:'pointer' }}>📁</button>
        </div>
      </div>

      {/* Tree */}
      <div style={{ flex:1, overflowY:'auto', paddingTop:4 }}>
        {creatingRoot && (
          <div style={{ padding:'4px 10px' }}>
            <input
              autoFocus value={newRootName} onChange={e => setNewRootName(e.target.value)}
              onKeyDown={submitRoot}
              onBlur={() => { setCreatingRoot(null); setNewRootName(''); }}
              placeholder={creatingRoot === 'file' ? `newfile.${projectLanguage === 'python' ? 'py' : 'js'}` : 'new-folder'}
              style={{ fontSize:12, width:180, padding:'3px 8px' }}
            />
          </div>
        )}
        {files.map(node => (
          <TreeNode
            key={node.path} node={node} depth={0}
            activePath={activeFilePath}
            onFileClick={onFileClick}
            onCreateItem={onCreateItem}
            onDeleteItem={onDeleteItem}
            projectLanguage={projectLanguage}
          />
        ))}
        {files.length === 0 && (
          <div style={{ padding:'20px 10px', fontSize:12, color:'var(--text-muted)', textAlign:'center' }}>
            No files yet.<br />Use 📄 or 📁 above to create one.
          </div>
        )}
      </div>

      {/* Show hidden toggle */}
      <div
        onClick={onToggleHidden}
        style={{ display:'flex', alignItems:'center', gap:6, padding:'6px 10px', fontSize:11, color:'var(--text-muted)', cursor:'pointer', borderTop:'1px solid var(--border)', flexShrink:0 }}
      >
        <input type="checkbox" checked={showHidden} readOnly style={{ width:12, height:12 }} />
        <span>Show hidden files</span>
      </div>
    </div>
  );
}

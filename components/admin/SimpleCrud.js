'use client';
import { useEffect, useState } from 'react';
import { api } from './api';
import { uploadFiles } from './ProductForm';

/**
 * fields: [{ k, label, type: 'text'|'number'|'checkbox'|'select'|'textarea'|'image'|'date'|'multi', options, help, full }]
 * columns: [{ k, label, render? }]
 */
export default function SimpleCrud({ title, subtitle, endpoint, fields, columns, empty, blank, extraOptions = {} }) {
  const [list, setList] = useState(null);
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState(null);
  const load = () => api(endpoint).then(setList).catch((e) => setMsg({ err: e.message }));
  useEffect(() => { load(); }, []); // eslint-disable-line

  const save = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      if (edit._id) await api(`${endpoint}/${edit._id}`, { method: 'PUT', body: edit });
      else await api(endpoint, { method: 'POST', body: edit });
      setEdit(null); setMsg({ ok: 'Saved' }); load();
    } catch (e2) { setMsg({ err: e2.message }); }
  };
  const del = async (row) => {
    if (!confirm('Delete this permanently?')) return;
    await api(`${endpoint}/${row._id}`, { method: 'DELETE' });
    load();
  };
  const set = (k, v) => setEdit({ ...edit, [k]: v });
  const opts = (f) => (typeof f.options === 'string' ? extraOptions[f.options] || [] : f.options || []);

  return (
    <>
      <div className="ah"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div><button className="ab o" onClick={() => setEdit({ ...blank })}>+ Add new</button></div>
      {msg && <div className={`msg ${msg.err ? 'err' : 'ok'}`}>{msg.err || msg.ok}</div>}
      {edit && (
        <form className="card" onSubmit={save} style={{ borderColor: '#f9c9ab' }}>
          <h3>{edit._id ? 'Edit' : 'New'}</h3>
          <div className="fg2">
            {fields.map((f) => (
              <div key={f.k} className="f" style={f.full ? { gridColumn: '1/-1' } : null}>
                {f.type !== 'checkbox' && <label>{f.label}</label>}
                {f.type === 'checkbox' ? (
                  <label className="chk"><input type="checkbox" checked={edit[f.k] !== false && !!(edit[f.k] ?? f.default)} onChange={(e) => set(f.k, e.target.checked)} />{f.label}</label>
                ) : f.type === 'select' ? (
                  <select style={{ width: '100%' }} value={edit[f.k] ?? ''} onChange={(e) => set(f.k, e.target.value)}>{opts(f).map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}</select>
                ) : f.type === 'textarea' ? (
                  <textarea rows={f.rows || 4} value={edit[f.k] || ''} onChange={(e) => set(f.k, e.target.value)} />
                ) : f.type === 'image' ? (
                  <div className="fl">
                    {edit[f.k] && <img src={edit[f.k]} alt="" style={{ width: 70, height: 90, objectFit: 'cover', borderRadius: 10 }} />}
                    <label className="ab sm">Upload<input type="file" accept="image/*" hidden onChange={async (e) => { const [u] = await uploadFiles(e.target.files); set(f.k, u); }} /></label>
                    {edit[f.k] && <button type="button" className="ab sm r" onClick={() => set(f.k, '')}>Remove</button>}
                  </div>
                ) : f.type === 'multi' ? (
                  <div className="fl">{opts(f).map((o) => (
                    <label key={o.value} className="chk"><input type="checkbox" checked={(edit[f.k] || []).includes(o.value)} onChange={() => { const a = edit[f.k] || []; set(f.k, a.includes(o.value) ? a.filter((x) => x !== o.value) : [...a, o.value]); }} />{o.label}</label>
                  ))}</div>
                ) : (
                  <input className="in" type={f.type || 'text'} required={f.required} value={f.type === 'date' ? (edit[f.k] ? String(edit[f.k]).slice(0, 10) : '') : edit[f.k] ?? ''} onChange={(e) => set(f.k, f.upper ? e.target.value.toUpperCase() : e.target.value)} placeholder={f.placeholder} />
                )}
                {f.help && <small>{f.help}</small>}
              </div>
            ))}
          </div>
          <div className="fl" style={{ marginTop: 16 }}><button className="ab o">Save</button><button type="button" className="ab" onClick={() => setEdit(null)}>Cancel</button></div>
        </form>
      )}
      <div className="card tw">
        <table className="t">
          <thead><tr>{columns.map((c) => <th key={c.k}>{c.label}</th>)}<th></th></tr></thead>
          <tbody>
            {list?.map((row) => (
              <tr key={row._id}>
                {columns.map((c) => <td key={c.k}>{c.render ? c.render(row) : String(row[c.k] ?? '')}</td>)}
                <td style={{ whiteSpace: 'nowrap' }}><button className="ab sm" onClick={() => setEdit(row)}>Edit</button> <button className="ab sm r" onClick={() => del(row)}>Delete</button></td>
              </tr>
            ))}
            {list && !list.length && <tr><td colSpan={columns.length + 1} style={{ color: '#8a8398', padding: 24, textAlign: 'center' }}>{empty}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

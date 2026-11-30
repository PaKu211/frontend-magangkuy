import { useState } from 'react';

const footerLinks = [
  { id: 'privasi', label: 'Kebijakan privasi', href: '#privasi' },
  { id: 'bantuan', label: 'Bantuan', href: '#bantuan' },
];

export function Header({ brand, tagline }) {
  return (
    <header className="header">
      <div className="brand">
        <div className="logo" aria-hidden="true">m</div>
        <span>{brand}</span>
      </div>
      <h1>{tagline}</h1>
    </header>
  );
}

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [message, setMessage] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    // Simulasi frontend, belum memanggil API autentikasi.
    setMessage('Form login berhasil divalidasi. Backend belum tersedia.');
  }

  return (
    <main className="login">
      <h2>Selamat datang kembali</h2>
      <p className="subtitle">Masuk untuk melanjutkan perjalanan magangmu.</p>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" placeholder="nama@email.com"
            autoComplete="email" required value={email}
            onChange={(event) => setEmail(event.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="password">Kata sandi</label>
          <div className="password-box">
            <input id="password" type={showPassword ? 'text' : 'password'}
              placeholder="Masukkan kata sandi" autoComplete="current-password"
              required value={password}
              onChange={(event) => setPassword(event.target.value)} />
            <button type="button" className="show-password"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
              {showPassword ? 'Sembunyikan' : 'Tampilkan'}
            </button>
          </div>
        </div>
        <div className="form-options">
          <label className="remember">
            <input type="checkbox" checked={remember}
              onChange={(event) => setRemember(event.target.checked)} />
            Ingat saya
          </label>
          <a href="#lupa-password">Lupa kata sandi?</a>
        </div>
        <button type="submit" className="btn-login">Masuk</button>
        {message && <p role="status" className="form-message">{message}</p>}
      </form>
      <p className="register">Baru di magangkuy? <a href="#daftar">Buat akun</a></p>
    </main>
  );
}

export function Footer({ links }) {
  return (
    <footer className="footer">
      <nav className="footer-links" aria-label="Tautan informasi">
        {links.map((link, index) => (
          <span key={link.id} className="footer-link-item">
            {index > 0 && <span aria-hidden="true">·</span>}
            <a href={link.href}>{link.label}</a>
          </span>
        ))}
      </nav>
      <p className="copyright">© 2026 magangkuy · Portal magang mahasiswa ITTS</p>
    </footer>
  );
}

export default function App() {
  return (
    <div className="container">
      <Header brand="magangkuy" tagline={<>Magang impian,<br />selangkah lebih dekat.</>} />
      <LoginForm />
      <Footer links={footerLinks} />
    </div>
  );
}

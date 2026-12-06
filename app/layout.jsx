import '../styles/globals.css';
import './style.css';

export const metadata = {
  title: '交付校对 PortProof',
  description: '跨境跟单在发出英文消息前，对照已确认的履约事实，拦住过头的承诺。',
};

export default function Layout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

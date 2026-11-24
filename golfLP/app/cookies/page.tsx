import fs from 'node:fs';
import path from 'node:path';
import SiteBehavior from '../SiteBehavior';

export const metadata = {
  title: 'Cookie Policy | eData Financial Group',
  description: 'Cookie Policy for the eData Golf ERP website.',
};

export default function Page() {
  const html = fs.readFileSync(path.join(process.cwd(), 'content/cookies.html'), 'utf8');
  return (
    <>
      <SiteBehavior />
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

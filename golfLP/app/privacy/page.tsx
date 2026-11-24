import fs from 'node:fs';
import path from 'node:path';
import SiteBehavior from '../SiteBehavior';

export const metadata = {
  title: 'Privacy Policy | eData Financial Group',
  description: 'Privacy Policy for the eData Golf ERP website.',
};

export default function Page() {
  const html = fs.readFileSync(path.join(process.cwd(), 'content/privacy.html'), 'utf8');
  return (
    <>
      <SiteBehavior />
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

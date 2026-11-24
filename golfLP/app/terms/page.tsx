import fs from 'node:fs';
import path from 'node:path';
import SiteBehavior from '../SiteBehavior';

export const metadata = {
  title: 'Terms & Conditions | eData Financial Group',
  description: 'Terms & Conditions for the eData Golf ERP website.',
};

export default function Page() {
  const html = fs.readFileSync(path.join(process.cwd(), 'content/terms.html'), 'utf8');
  return (
    <>
      <SiteBehavior />
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

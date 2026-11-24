import fs from 'node:fs';
import path from 'node:path';
import SiteBehavior from './SiteBehavior';

export default function HomePage() {
  const html = fs.readFileSync(path.join(process.cwd(), 'content/home.html'), 'utf8');
  return (
    <>
      <SiteBehavior />
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

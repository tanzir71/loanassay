import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DropZone, FieldMappingRow, PermissionCell } from '../components';

const columns = [
  { source: 'Applicant Name', field: 'applicant.trade_name', sample: 'NIZAM & BROTHERS', match: 97 },
  { source: 'Facility', field: 'case.product_code', sample: 'WC / CC', match: 71 },
  { source: 'Biz Start', field: 'applicant.established_on', sample: '12/03/2014', match: 64 },
  { source: 'Remarks', field: null, sample: 'called twice', match: 0 },
];
const fields = ['applicant.trade_name', 'case.product_code', 'applicant.established_on', 'case.remarks'];

function Mapping() {
  const [choices, setChoices] = useState<Record<string, string | null>>({});
  return (
    <div style={{ maxWidth: 860, overflowX: 'auto' }}>
      <div style={{ background: '#fff', minWidth: 860 }}>
        {columns.map(({ source, field, match, sample }) => {
          const edited = source in choices;
          const value = edited ? choices[source] : field;
          return <FieldMappingRow key={source} source={source} sample={sample}
            match={value === field ? match : 0} field={value} options={fields}
            status={!value ? 'skip' : edited || match >= 85 ? 'mapped' : 'pick'}
            onChange={(next) => setChoices({ ...choices, [source]: next })} />;
        })}
      </div>
    </div>
  );
}

function DropExample() {
  const [count, setCount] = useState(0);
  return (
    <div style={{ maxWidth: 720 }}>
      <DropZone onFiles={(files) => setCount(files.length)} />
      <output style={{ fontSize: 12 }}>{count > 0 && `${count} file${count === 1 ? '' : 's'} selected locally. Nothing uploaded.`}</output>
    </div>
  );
}

const meta: Meta<typeof Mapping> = { title: 'Workflows/Upload, mapping and access', component: Mapping };
export default meta;
export const FieldMapping: StoryObj<typeof Mapping> = {};
export const Drop: StoryObj<typeof Mapping> = { render: () => <DropExample /> };
export const Permissions: StoryObj<typeof Mapping> = {
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, background: '#fff', padding: 16 }}>
      <PermissionCell access="full" color="#1a7f52" /><PermissionCell access="scoped" color="#c98a14" /><PermissionCell access="none" />
    </div>
  ),
};

export default function ColorSwatches({item}){
 const secondary=Object.hasOwn(item,'secondaryColor')?item.secondaryColor:item.colorAnalysis?.secondary;
 return <span className="garment-swatches" aria-label={'主色 '+item.color+'；'+(secondary?'輔色 '+secondary:'未設定輔色')}><i className="garment-swatch" style={{background:item.color}} title={'主色 '+item.color}/><i className={'garment-swatch'+(!secondary?' no-accent':'')} style={secondary?{background:secondary}:undefined} title={secondary?'輔色 '+secondary:'未設定輔色'} /></span>;
}

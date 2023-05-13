import GibbonLine from '../../homepage/mobile/GibbonLine'
import './TrustedByV2.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}
const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const TrustedByV2 = (props) => {
    const TRUSTED_BY_V2_IMAGES = [
        {
            image: images['trusted_by_v2_1.png'].default,
            txt_1: "3,000+",
            txt_2: props.text_1,
            border_radius: "6px 0 0 6px",
            border_color: "#BEBEBE"
        },
        {
            image: images['trusted_by_v2_2.png'].default,
            txt_1: props.text_3,
            txt_2: props.text_2,
            border_radius: "0",
            border_color: "#BEBEBE #BEBEBE #BEBEBE #FFFFFF"
        },
        {
            image: images['trusted_by_v2_3.png'].default,
            txt_1: "15,000+",
            txt_2: "Creators",
            border_radius: "0",
            border_color: "#BEBEBE #BEBEBE #BEBEBE #FFFFFF"
        },
        {
            image: images['trusted_by_v2_4.png'].default,
            txt_1: "20,000+",
            txt_2: "Educators",
            border_radius: "0 6px 6px 0",
            border_color: "#BEBEBE #BEBEBE #BEBEBE #FFFFFF"
        },
    ]
    return (
        <div className="row" style={window.location.pathname === '/ppc' ? { paddingBottom: '1.4rem' } : {}}>
            <div className="col-12">
                <div className="trusted_by_v2_heading">Trusted By</div>
                { window.location.pathname === '/ppc' ? <div className='mt-1 mb-1'><GibbonLine /></div> : '' }
                <div className='row trusted_by_v2_content_container'>
                    {/* below design can not have more than four columns in a row */}
                    {TRUSTED_BY_V2_IMAGES.map((trusted_by_v2, i) => {
                        return (
                            <div className="col-3 trusted_by_v2_col" style={{borderRadius:trusted_by_v2.border_radius,borderColor:trusted_by_v2.border_color}} key={i}>
                                <img src={trusted_by_v2.image} className="trusted_by_v2_img" loading="lazy" alt='trusted_by_v2' />
                                <div className="trusted_by_v2_txt_1" >{trusted_by_v2.txt_1}</div>
                                <div className="trusted_by_v2_txt_2" >{trusted_by_v2.txt_2}</div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    )
}
TrustedByV2.defaultProps = {
    text_1: "Brands",
    text_2: "Institutes",
    text_3: "10,000+"
}
export default TrustedByV2

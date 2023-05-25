import DesktopLine from '../../homepage/desktop/DesktopLine';
import './DesktopTrustedByV2.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const DesktopTrustedByV2 = (props) => {
    const DESKTOP_TRUSTED_BY_V2_IMAGES = [
        {
            image: images['trusted_by_v2_1.png'].default,
            txt_1: "3,000+",
            txt_2: props.text_1,
            border_radius: "14px 0 0 14px",
            border_color: "#C8CFDC #ECECEC #C8CFDC #C8CFDC"
        },
        {
            image: images['trusted_by_v2_2.png'].default,
            txt_1: props.text_3,
            txt_2: props.text_2,
            border_radius: "0",
            border_color: "#C8CFDC #ECECEC"
        },
        {
            image: images['trusted_by_v2_3.png'].default,
            txt_1: "15,000+",
            txt_2: "Creators",
            border_radius: "0",
            border_color: "#C8CFDC #ECECEC #C8CFDC"
        },
        {
            image: images['trusted_by_v2_4.png'].default,
            txt_1: "20,000+",
            txt_2: "Educators",
            border_radius: "0 14px 14px 0",
            border_color: "#C8CFDC #C8CFDC #C8CFDC #ECECEC"
        },
    ]
    return (
        <div className="row" style={ window.location.pathname === '/' ? { paddingBottom: '.8%' } : {padding:'1.5em 0 3em 0'} } >
            <div className="col-12">
                <div className="desktop_trusted_by_v2_heading" style={ window.location.pathname === '/ppc' ? { fontSize: '2.5vw', fontWeight:'600' } : {} }>Trusted By
                {
                    window.location.pathname === '/ppc' ?
                    <div className='pb-2 pt-2'>
                        <DesktopLine />
                    </div>
                    : ''
                }
                </div>
                <div className='row desktop_trusted_by_v2_content_container' style={ window.location.pathname === '/ppc' ? { boxShadow: '2px 11px 15px rgba(171, 50, 50, 0.17)',borderRadius: '14px' } : {}}>
                    {/* below design can not have more than four columns in a row */}
                    {DESKTOP_TRUSTED_BY_V2_IMAGES.map((trusted_by_v2, i) => {
                        return (
                            <div className="col-3 desktop_trusted_by_v2_col" style={{ borderRadius: trusted_by_v2.border_radius, borderColor: trusted_by_v2.border_color }} key={i}>
                                <div className="row">
                                    <div className='col-4 text-center'>
                                        <img src={trusted_by_v2.image} className="desktop_trusted_by_v2_img" alt='trusted_by_v2' />
                                    </div>
                                    <div className='col-8'>
                                        <div className="desktop_trusted_by_v2_txt_1" >{trusted_by_v2.txt_1}</div>
                                        <div className="desktop_trusted_by_v2_txt_2" >{trusted_by_v2.txt_2}</div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    )
}

DesktopTrustedByV2.defaultProps = {
    text_1: "Brands",
    text_2: "Institutes",
    text_3: "10,000+"
}

export default DesktopTrustedByV2

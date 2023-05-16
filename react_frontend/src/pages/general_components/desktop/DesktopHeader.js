import './DesktopHeader.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const path_name = window.location.pathname;

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));

function DesktopHeader(props) {
    let openWhatsapp = () => {
        window.open("https://wa.me/+918303174768");
    }

    return (
        <div className="row  desktop_main_container desktop_header">
            <div className="col-10">
                <div className="row">
                    <div className="col-4">
                        {
                            path_name !== '/ppc' ?
                                <>
                                    <img src={images[props.logo].default} width="63%" height="auto" className="desktop_gibbon_icon " alt="logo" />
                                    <span>
                                        <a className="blog_active" href='https://gibbon.edugorilla.com/blog/'>Blog</a>
                                    </span>
                                </>
                                :
                                <img src={images[props.logo].default} width="45%" height="auto" className="desktop_gibbon_icon " alt="logo" />
                        }
                    </div>
                </div>
            </div>
            <div className="col-2">
                <div className="desktop_connect row" onClick={openWhatsapp} style={{ display: path_name === '/ppc' ? 'none' : '' }}>
                    <div className="col-2">
                        <img src={images['icons8-whatsapp.svg'].default} alt="connect" className="desktop_whatsapp_icon" />
                    </div>
                    <div className="col-10">
                        <p className='desktop_top_content'>TALK TO EXPERTS</p>
                        <p className='desktop_lower_content'>(10 AM to 7 PM)</p>
                    </div>
                </div>
            </div>
        </div>
    )
}

DesktopHeader.defaultProps = {
    logo: "logo_homepage.png"
}

export default DesktopHeader

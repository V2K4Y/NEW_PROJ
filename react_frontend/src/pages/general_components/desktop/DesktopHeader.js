import { NavLink } from 'react-router-dom';
import './DesktopHeader.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));


function DesktopHeader(props) {
    const color_onactive = {
        color: '#EF4129'
    };
    const color_defined = {
        color: '#8a8787'
    };
    let openWhatsapp = () => {
        window.open("https://wa.me/+918303174768");
    }
    return (
        <div className="row  desktop_main_container desktop_header">
            <div className="col-10">
                <div className="row">
                    <div className="col-3 pt-2">
                        <img src={images[props.logo].default} width="55%" height="auto" className="desktop_gibbon_icon " alt="logo" />
                    </div>
                    <div className="option_col col-1 pt-4 pb-3">
                        <NavLink to="/coaching" style={({ isActive }) =>
                            isActive ? color_onactive : color_defined
                        } className="institue_active">Institute</NavLink>
                    </div>
                    <div className="option_col col-1 pt-4 pb-3">
                        <NavLink to="/school" style={({ isActive }) =>
                            isActive ? color_onactive : color_defined
                        } className="school_active">School</NavLink>
                    </div>
                    <div className="option_col col-1 pt-4 pb-3">
                        <NavLink to="/blog" style={({ isActive }) =>
                            isActive ? color_onactive : color_defined
                        } className="school_active">Blog</NavLink>
                    </div>
                </div>
            </div>
            <div className="col-2 pt-1">
                <div className="desktop_connect row" onClick={openWhatsapp}>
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




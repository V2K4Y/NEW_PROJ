import './DesktopHeader.css'
import Whatsapp from '../../../assets/whatsapp_icon.jpg'
import Logo from '../../../assets/logo.jpg'

const path_name = window.location.pathname

function DesktopHeader() {

    let openWhatsapp = () => {
        window.open("https://api.whatsapp.com/send/?phone=+91-7307069083");
    }
    let openHomepage = () => {
        window.open("/");
    }

    return (
        <div className="row  desktop_main_container desktop_header">
            <div className="col-10">
                <div className="row">
                    <div className="col-3 pt-2">
                        <img src={Logo} onClick={openHomepage} width="55%" height="auto" className="desktop_gibbon_icon " alt="logo" />
                    </div>
                    <div className="option_col col-1 pt-4 pb-3" style={{ display: path_name === '/coaching' ? 'none' : 'block' }}>
                        <a href="/coaching" style={{ color: path_name === '/coaching' ? '#EF4129' : '#939393' }} className="institue_active">Institute</a>
                    </div>
                    <div className="option_col col-1 pt-4 pb-3" style={{ display: path_name === '/school' ? 'none' : 'block' }}>
                        <a href="/school" style={{ color: path_name === '/school' ? '#EF4129' : '#939393' }} className="school_active">School</a>
                    </div>
                    <div className="option_col col-1 pt-4 pb-3">
                        <a href="/blog" style={{ color: '#939393' }} className="school_active">Blog</a>
                    </div>
                </div>
            </div>
            <div className="col-2 pt-1">
                <div className="desktop_connect row" onClick={openWhatsapp}>
                    <div className="col-2">
                        <img src={Whatsapp} alt="connect" className="desktop_whatsapp_icon" />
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

export default DesktopHeader




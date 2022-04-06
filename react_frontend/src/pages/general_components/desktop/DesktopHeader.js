import './DesktopHeader.css'
import Whatsapp from '../../../assets/whatsapp_icon.png'
import Logo from '../../../assets/logo.png'

function DesktopHeader() {

    let openWhatsapp = () => {
        window.open("https://api.whatsapp.com/send/?phone=+91-7307069083");
    }

    return (
        <div className="row  desktop_main_container desktop_header">
            <div className="col-10">
                <img src={Logo} width="13%" height="auto" className="desktop_gibbon_icon " alt="logo" />
            </div>
            <div className="col-2">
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




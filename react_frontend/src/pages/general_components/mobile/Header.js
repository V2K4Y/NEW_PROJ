import './Header.css';
import Whatsapp from '../../../assets/whatsapp_icon.jpg';
import Logo from '../../../assets/logo.jpg';

const path_name = window.location.pathname

function Header() {

    let openInstitute = () => {
        window.open("/coaching");
    }
    let openSchool = () => {
        window.open("/school");
    }
    let openWhatsapp = () => {
        window.open("https://api.whatsapp.com/send/?phone=+91-7307069083");
    }
    let openBlogs = () => {
        window.open("/blog");
    }
    let openHomepage = () => {
        window.open("/");
    }

    return (
        <div className="row">
            <div className="col-12">
                <div className="row header">
                    <div className="col-7">
                        <img src={Logo} onClick={openHomepage} width="50%" loading="lazy" height="auto" alt="logo" />
                    </div>
                    <div className="col-5" onClick={openWhatsapp}>
                        <div className="connect_2 row">
                            <div className="col-3">
                                <img src={Whatsapp} loading="lazy" width="85%" height="auto" style={{ marginTop: "0.2em" }} alt="Connect" />
                            </div>
                            <div className="col-9">
                                <div className='top_content'>TALK TO EXPERTS</div>
                                <div className='lower_content'>(10 AM to 7 PM)</div>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="btn-group toggle_button">
                    <button className="btn btn-sm dropdown-toggle header_dropdown" type="button" data-bs-toggle="dropdown" aria-expanded="false" ></button>
                    <ul className="dropdown-menu">
                        <li onClick={openInstitute} style={{display: path_name === '/coaching' ? 'none' : 'block' }} className="toggle_option">Institute</li>
                        <li onClick={openSchool} style={{display: path_name === '/school' ? 'none' : 'block' }} className="toggle_option">School</li>
                        <li onClick={openBlogs} className="toggle_option">Blog</li>
                    </ul>
                </div>
            </div>
        </div>
    )
}

export default Header

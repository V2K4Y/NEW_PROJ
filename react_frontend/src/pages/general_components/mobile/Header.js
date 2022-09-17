import './Header.css';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));

const path_name = window.location.pathname

function Header(props) {

    let openInstitute = () => {
        window.open("/coaching");
    }
    let openSchool = () => {
        window.open("/school");
    }
    let openWhatsapp = () => {
        window.open("https://wa.me/+917307069083");
    }
    let openBlogs = () => {
        window.open("/blog");
    }

    return (
        <div className="row">
            <div className="col-12">
                <div className="row header">
                    <div className="col-7">
                        <img src={images[props.logo].default}  width="50%" loading="lazy" height="auto" alt="logo" />
                    </div>
                    <div className="col-5" onClick={openWhatsapp}>
                        <div className="connect_2 row">
                            <div className="col-3">
                                <img src={images['whatsapp_icon.jpg'].default} loading="lazy" width="85%" height="auto" style={{ marginTop: "0.2em" }} alt="Connect" />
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

Header.defaultProps = {
    logo: "logo_homepage.png"
}

export default Header

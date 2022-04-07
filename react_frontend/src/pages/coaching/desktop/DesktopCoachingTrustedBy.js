import { Component } from 'react'
import './DesktopCoachingTrustedBy.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
export class DesktopCoachingTrustedBy extends Component {
    constructor(props) {
        super(props)

        this.state = {
            trusted_by_images: [
                {
                    image: images['trusted_by_1.png'].default,
                    txt_1: "3,000+",
                    txt_2: props.text_1,
                },
                {
                    image: images['trusted_by_2.png'].default,
                    txt_1: props.text_3,
                    txt_2: props.text_2,
                },
                {
                    image: images['trusted_by_3.png'].default,
                    txt_1: "20,000+",
                    txt_2: "Teachers",
                },
                {
                    image: images['trusted_by_4.png'].default,
                    txt_1: "2,00,00,000+",
                    txt_2: "Students",
                },
            ]
        }
    }
    render() {
        return (
            <div className="trusted_by_container row">
                <div className="col-3">
                    <p className="vertical_line desktop_trusted_by_heading">Trusted by</p>
                </div>
                {this.state.trusted_by_images.map((trusted_by) => {
                    return (
                        <div className="col-2 trusted_by_img">
                            <div className="row">
                                <div className="col-4">
                                    <img src={trusted_by.image} alt='trusted_by' />
                                </div>
                                <div className="col-8">
                                    <p className="trusted_by_txt_1">{trusted_by.txt_1}<br />
                                        <span className="trusted_by_txt_2">{trusted_by.txt_2}</span>
                                    </p>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        )
    }
}

DesktopCoachingTrustedBy.defaultProps = {
    text_1: "Brands",
    text_2: "Institutes",
    text_3: "10,000+"
}

export default DesktopCoachingTrustedBy

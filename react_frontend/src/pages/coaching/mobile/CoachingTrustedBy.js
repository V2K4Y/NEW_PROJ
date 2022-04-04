import { Component } from 'react'
import "./CoachingTrustedBy.css";

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
export class CoachingTrustedBy extends Component {
    constructor(props) {
        super(props)

        this.state = {
            trusted_by_images: [
                {
                    image1: images['trusted_by_1.png'].default,
                    image2: images['trusted_by_2.png'].default,
                    text_1_1: "3,000+",
                    text_1_2: props.text_3,
                    text_2_1: props.text_1,
                    text_2_2: props.text_2,
                },
                {
                    image1: images['trusted_by_3.png'].default,
                    image2: images['trusted_by_4.png'].default,
                    text_1_1: "20,000+",
                    text_1_2: "2,00,00,000+",
                    text_2_1: "Teachers",
                    text_2_2: "Students",
                },
            ]
        }
    }
    render() {
        return (
            <div className="row mobile_trusted_by_container" style={{ width: "auto", marginBottom: "8%" }}>
                <div className="col-12">
                    <p className="mobile_trusted_by_heading"> Trusted By </p>
                    {this.state.trusted_by_images.map((trusted_by) => {
                        return (
                            <div className="row">
                                <div className="col-6 mobile_trusted_by_col">
                                    <img src={trusted_by.image1} alt="trusted_by" />
                                    <p className="mobile_trusted_by_txt1"> {trusted_by.text_1_1}</p>
                                    <p className="mobile_trusted_by_txt2"> {trusted_by.text_2_1}</p>
                                </div>
                                <div className="col-6 mobile_trusted_by_col">
                                    <img src={trusted_by.image2} alt="trusted_by" />
                                    <p className="mobile_trusted_by_txt1"> {trusted_by.text_1_2}</p>
                                    <p className="mobile_trusted_by_txt2"> {trusted_by.text_2_2}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        )
    }
}

CoachingTrustedBy.defaultProps = {
    text_1: "Brands",
    text_2: "Institutes",
    text_3: "10,000+"
}

export default CoachingTrustedBy


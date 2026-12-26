<p align="center">
  <img src="https://raw.githubusercontent.com/datonefeed/repolly/main/site/repolly.gif" width="880" alt="repolly thấy một hàm được viết 55 lần trong VS Code, rồi tìm hàm theo ví dụ">
</p>

# repolly

**Hàm này có rồi.**

[English](README.md) · Tiếng Việt

repolly chạy các hàm trong repo JavaScript hoặc TypeScript của bạn, hỏi chúng cùng một bộ câu hỏi rồi so câu trả lời. Nhờ vậy nó thấy được những hàm bị viết hai lần dù chữ khác hẳn nhau, những bản chép đã lệch nhau, và những câu trả lời mà lần sửa vừa rồi của bạn làm thay đổi.

```
npx repolly
```

Không cần cấu hình, không cần tài khoản, không gọi AI. Code của bạn không rời khỏi máy. Cần Node 22.13 trở lên.

## Nó tìm thấy gì trong những dự án bạn biết

{{TABLE}}

Đây đều là những dự án tốt. Repo nào có từ hai người viết, hoặc hai agent viết, cũng sẽ như vậy. [Bấm xem cả {{N}} dự án](https://datonefeed.github.io/repolly/), hoặc tự hỏi các hàm ở đó: gõ "Đà Nẵng" và nghe 22 hàm tạo slug trong Cline trả lời 9 kiểu khác nhau.

Đáng xem hơn cả là những bản chép không còn giống nhau. Trong VS Code:

| Hỏi câu này | nó trả lời | nhưng ở chỗ khác |
|---|---|---|
| `isObject([])` | `false` ở 58 chỗ | `true` ở 18 chỗ |
| `isTokenCount(1.5)` | `false` ở 7 chỗ | `true` ở 4 chỗ |
| `errorMessage({ message: "x" })` | `"[object Object]"` ở 7 chỗ | `"x"` ở 3 chỗ |
| `escapeHtml("&")` | `"&amp;"` ở 7 chỗ | `"&#38;"` ở 1 chỗ |

## Bốn câu hỏi nó trả lời

**Trong repo có gì bị viết hai lần?**

```
npx repolly
```

Liệt kê các bản chép, và các hàm cùng tên nhưng trả lời khác nhau, kèm đúng câu hỏi làm chúng khác nhau. Sau đó mở một trang xem code cạnh nhau. Lần đầu mất từ vài giây đến vài phút. Các lệnh khác dùng lại kết quả đó và chỉ hỏi phần vừa đổi.

**Lần sửa này thật ra đổi những gì?**

```
npx repolly diff          # so với commit gần nhất
npx repolly diff main     # cả nhánh
```

`git diff` cho biết dòng nào đổi. Lệnh này cho biết câu trả lời nào đổi, kể cả ở những hàm bạn không đụng vào nhưng có dùng thứ bạn vừa sửa. Refactor đúng thì danh sách phải trống.

**Có hàm nào làm việc này chưa?**

```
npx repolly find "Hello, World!" "hello-world"
```

Đưa đầu vào và kết quả bạn muốn. Nó gọi mọi hàm nhận được đầu vào đó rồi cho biết hàm nào trả về đúng như vậy, hoặc gần như vậy.

**Tôi có vừa viết lại thứ đã có không?**

```
npx repolly check         # mọi thứ chưa commit
npx repolly same slugify src/new.ts:toSlug
```

## Dùng với Claude Code và các agent khác

Agent hay viết lại hàm đã có, vì nó không nhìn thấy cả repo. repolly nhắc nó.

```
/plugin install repolly --marketplace datonefeed/repolly
```

Claude sẽ có thêm một skill để hỏi `repolly find` trước khi viết hàm mới và chạy `repolly diff` sau khi refactor. Kèm theo là một hook chạy nền, chỉ lên tiếng khi Claude vừa viết lại một hàm đã có. Lúc chưa dùng tới, cả hai chỉ tốn khoảng 70 token mỗi phiên.

Với Codex, Cursor và các agent đọc được skill: `npx skills add datonefeed/repolly`.

## Chắc đến đâu?

Trả lời giống nhau là bằng chứng mạnh, không phải chứng minh. repolly chỉ gọi hai hàm là bản chép của nhau khi mọi phần code của chúng đã chạy, mọi phép kiểm tra trong đó đã trả lời cả có lẫn không, không hàm nào nhớ gì từ lần gọi trước, và mọi câu trả lời đều đọc được. Thiếu một điều thì nó chỉ nói "có vẻ giống".

{{SURE}}

Hãy đọc code trước khi gộp hai hàm. Có khi hôm nay chúng chỉ tình cờ giống nhau.

## Có an toàn không?

Nó chạy code trong repo của bạn nên code đó bị khoá lại: một tiến trình riêng, không ghi được file, không mở được chương trình khác, không đọc được phần còn lại của ổ đĩa. Trên Linux, và trên mọi hệ điều hành từ Node 25, tiến trình đó cũng không có mạng. Đồng hồ, số ngẫu nhiên, hệ thống file, trình duyệt và `process.exit` đều được thay thế. Chi tiết ở [SECURITY.md](SECURITY.md). Dù vậy, đừng chạy nó trên một repo mà bạn không dám chạy test.

## Chưa làm được gì

Hàm async, class, hàm nằm trong hàm khác, component React, và mọi thứ cần mạng, ổ đĩa hay màn hình. Ở một repo bình thường, nó hỏi được khoảng một nửa số hàm nằm ở cấp ngoài cùng của file. Chưa có ngôn ngữ nào ngoài JavaScript và TypeScript.

## Đóng góp

Thứ quý nhất bạn có thể gửi là một kết quả sai: hai hàm bị gọi là giống nhau trong khi không phải. [CONTRIBUTING.md](CONTRIBUTING.md) có hướng dẫn.

MIT.
